package com.mrp4sten.shapeup.framework.adapters.out.document;

import com.mrp4sten.shapeup.application.ports.out.ReportRendererPort;
import com.mrp4sten.shapeup.domain.model.Adr;
import com.mrp4sten.shapeup.domain.model.Pitch;
import com.mrp4sten.shapeup.domain.model.ProjectReport;
import com.mrp4sten.shapeup.domain.model.Task;
import com.mrp4sten.shapeup.domain.model.UseCase;
import jakarta.enterprise.context.ApplicationScoped;
import java.util.Arrays;
import java.util.List;
import java.util.Locale;
import java.util.stream.Collectors;

/**
 * Writes a project as a self-contained LaTeX article. It compiles with XeLaTeX (what the API uses) and pdfLaTeX.
 * Every value typed by a user goes through {@link #escape}, so text can never become LaTeX commands.
 */
@ApplicationScoped
public class LatexReportRenderer implements ReportRendererPort {

    private static final String PREAMBLE = """
            \\documentclass[11pt,a4paper]{article}
            \\usepackage{iftex}
            \\ifPDFTeX
              \\usepackage[utf8]{inputenc}
              \\usepackage[T1]{fontenc}
              \\usepackage{lmodern}
            \\fi
            \\usepackage[margin=2.5cm]{geometry}
            \\usepackage{longtable}
            \\usepackage{booktabs}
            \\usepackage{array}
            \\usepackage[hidelinks]{hyperref}
            \\setlength{\\parindent}{0pt}
            \\setlength{\\parskip}{0.5em}
            """;

    @Override
    public String render(ProjectReport report) {
        var out = new StringBuilder(PREAMBLE);
        int weeks = report.project().getAppetiteWeeks();
        int hours = report.sections().stream().mapToInt(s -> s.useCase().getDetails().effortTimeHours()).sum();

        out.append("\\title{").append(escape(report.project().getName())).append("\\\\[0.3em]\\large Project documentation}\n")
                .append("\\author{}\n\\date{\\today}\n\\begin{document}\n\\maketitle\n")
                .append("\\textbf{Status:} ").append(statusLabel(report.project().getPitchStatus())).append(" \\quad ")
                .append("\\textbf{Appetite:} ").append(weeks).append(weeks == 1 ? " week" : " weeks")
                .append(" \\quad \\textbf{Use cases:} ").append(report.sections().size())
                .append(" \\quad \\textbf{Estimated effort:} ").append(hours).append(" h\n\n");

        appendPitch(out, report.project().getPitch());

        boolean hasAdrs = !report.adrs().isEmpty();
        if (report.sections().isEmpty()) {
            out.append("This project has no use cases yet.\n\n");
        }
        if (!report.sections().isEmpty() || hasAdrs) {
            // The pitch reads on its own, so the detail starts on a fresh page
            out.append("\\newpage\n\\tableofcontents\n\\newpage\n");
            // Parts only help when there are two kinds of content to tell apart
            if (hasAdrs && !report.sections().isEmpty()) {
                out.append("\\part{Use cases}\n");
            }
            report.sections().forEach(section -> appendSection(out, section));
        }
        if (hasAdrs) {
            if (!report.sections().isEmpty()) {
                out.append("\\newpage\n");
            }
            out.append("\\part{Architecture decision records}\n");
            report.adrs().forEach(adr -> appendAdr(out, adr, report.adrs()));
        }
        return out.append("\\end{document}\n").toString();
    }

    private void appendPitch(StringBuilder out, Pitch pitch) {
        out.append("\\section*{Problem}\n").append(pitchText(pitch.problem()))
                .append("\\section*{Solution}\n").append(pitchText(pitch.solution()))
                .append("\\section*{Risks and boundaries}\n")
                .append("\\subsection*{Rabbit holes}\n").append(pitchText(pitch.rabbitHoles()))
                .append("\\subsection*{No-gos}\n").append(pitchText(pitch.noGos()));
    }

    private static String pitchText(String value) {
        return (value.isEmpty() ? "\\emph{Not defined yet.}" : LatexMarkdown.toLatex(value)) + "\n\n";
    }

    private void appendAdr(StringBuilder out, Adr adr, List<Adr> all) {
        Adr.Details details = adr.getDetails();
        String heading = label(adr) + ": " + escape(details.title());
        // Unnumbered: the ADR number is its identifier, a section number next to it would only confuse
        out.append("\\section*{").append(heading).append("}\n")
                .append("\\addcontentsline{toc}{section}{").append(heading).append("}\n");

        String status = details.status().name().charAt(0) + details.status().name().substring(1).toLowerCase(Locale.ROOT);
        if (details.supersededById() != null) {
            status += all.stream()
                    .filter(other -> other.getId().equals(details.supersededById()))
                    .findFirst()
                    .map(other -> " by " + label(other))
                    .orElse("");
        }
        field(out, "Status", status);
        field(out, "Date", details.decidedOn().toString());
        markdownField(out, "Context", details.context());
        markdownField(out, "Decision", details.decision());
        markdownField(out, "Consequences", details.consequences());
    }

    private static String label(Adr adr) {
        return String.format(Locale.ROOT, "ADR-%03d", adr.getNumber());
    }

    private void appendSection(StringBuilder out, ProjectReport.Section section) {
        UseCase.Details details = section.useCase().getDetails();
        String heading = "UC-{}" + section.useCase().getId() + ": " + escape(details.name());
        // Unnumbered like ADRs: the id is how the app and the text refer to a use case
        out.append("\\section*{").append(heading).append("}\n")
                .append("\\addcontentsline{toc}{section}{").append(heading).append("}\n");

        field(out, "Actors", details.actors());
        field(out, "Scope", details.scope());
        field(out, "Level", details.level());
        field(out, "Estimated effort", details.effortTimeHours() + " h");
        if (!details.tags().isEmpty()) {
            field(out, "Tags", String.join(", ", details.tags()));
        }
        markdownField(out, "Preconditions", details.flowPreconditions());
        markdownField(out, "Brief course of action", details.flowBriefCourseAction());
        markdownField(out, "Postconditions", details.flowPostconditions());
        appendTasks(out, section.tasks());
    }

    private void field(StringBuilder out, String label, String value) {
        out.append("\\subsection*{").append(label).append("}\n").append(paragraphs(value)).append("\n\n");
    }

    private void markdownField(StringBuilder out, String label, String value) {
        out.append("\\subsection*{").append(label).append("}\n").append(LatexMarkdown.toLatex(value)).append("\n\n");
    }

    private void appendTasks(StringBuilder out, List<Task> tasks) {
        out.append("\\subsection*{Tasks}\n");
        if (tasks.isEmpty()) {
            out.append("No tasks yet.\n\n");
            return;
        }
        out.append("\\begin{longtable}{@{}>{\\raggedright\\arraybackslash}p{0.6\\linewidth}")
                .append(">{\\raggedright\\arraybackslash}p{0.2\\linewidth}r@{}}\n")
                .append("\\toprule\nTask & Assigned to & Progress \\\\\n\\midrule\n\\endhead\n");
        for (Task task : tasks) {
            // The leading {} stops a name that starts with [ or * from being read as an argument of the previous \\
            out.append("{}\\textbf{T-{}").append(task.getId()).append("} ").append(escape(task.getName()));
            if (task.getDescription() != null) {
                out.append("\\newline{\\small ").append(escape(task.getDescription())).append('}');
            }
            if (!task.getTags().isEmpty()) {
                out.append("\\newline{\\footnotesize\\itshape ").append(escape(String.join(", ", task.getTags()))).append('}');
            }
            out.append(" & ").append(task.getAssignee() == null ? "---" : escape(task.getAssignee().displayName()))
                    .append(" & ").append(task.getProgress()).append("\\% \\\\\n\\addlinespace\n");
        }
        out.append("\\bottomrule\n\\end{longtable}\n\n");
    }

    /** SHAPING becomes Shaping, and so on. */
    static String statusLabel(com.mrp4sten.shapeup.domain.model.PitchStatus status) {
        String name = status.name();
        return name.charAt(0) + name.substring(1).toLowerCase(java.util.Locale.ROOT);
    }

    /** Each non-blank line of a long text becomes its own paragraph. */
    static String paragraphs(String text) {
        return Arrays.stream(text.split("\\R"))
                .filter(line -> !line.isBlank())
                .map(line -> "{}" + escape(line.strip()))
                .collect(Collectors.joining("\n\n"));
    }

    /** Makes arbitrary text safe to place in LaTeX. Line breaks and control characters become spaces. */
    static String escape(String text) {
        var out = new StringBuilder(text.length());
        text.codePoints().forEach(c -> {
            switch (c) {
                case '\\' -> out.append("\\textbackslash{}");
                case '&', '%', '$', '#', '_', '{', '}' -> out.append('\\').appendCodePoint(c);
                case '~' -> out.append("\\textasciitilde{}");
                case '^' -> out.append("\\textasciicircum{}");
                case '<' -> out.append("\\textless{}");
                case '>' -> out.append("\\textgreater{}");
                // Brackets are grouped so they are never taken as an optional argument
                // Keeps "--help" from turning into a dash ligature
                case '-' -> out.append("-{}");
                case '[' -> out.append("{[}");
                case ']' -> out.append("{]}");
                default -> {
                    if (Character.isISOControl(c)) {
                        out.append(' ');
                    } else {
                        out.appendCodePoint(c);
                    }
                }
            }
        });
        return out.toString();
    }
}
