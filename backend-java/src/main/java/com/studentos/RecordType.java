package com.studentos;

import java.math.BigDecimal;
import java.net.URI;
import java.time.*;
import java.util.*;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

enum RecordType {
    SEMESTERS("semesters", "term", text("name", 120, true), integer("term", 1, 20, true)),
    SUBJECTS("subjects", "name", integer("semester_id", 1, Long.MAX_VALUE, true), text("name", 120, true),
        decimal("credits", "0.01", "999.99", true), decimal("grade_points", "0", "10", false),
        integer("total_classes", 0, 100000, true), integer("attended_classes", 0, 100000, true)),
    EVENTS("events", "event_date, event_time", text("title", 120, true),
        choice("type", "Lecture", "Examination", "Interview", "Personal"), date("event_date", true), time("event_time"),
        text("location", 160, false), text("description", 10000, false)),
    TASKS("tasks", "deadline", text("title", 120, true), text("description", 10000, false), date("deadline", true),
        choice("priority", "Low", "Medium", "High"), choice("status", "Pending", "In progress", "Completed"),
        integer("estimated_minutes", 1, 100000, false), integer("actual_minutes", 1, 100000, false)),
    PLACEMENTS("placements", "deadline", text("company", 120, true), text("role", 120, true),
        text("description", 10000, false), text("required_skills", 2000, false), decimal("minimum_cgpa", "0", "10", false),
        date("deadline", false), date("interview_date", false), choice("status", "Interested", "Applied", "Interview", "Offer", "Rejected")),
    SKILLS("skills", "name", text("name", 120, true), choice("type", "Technical", "Soft"),
        choice("proficiency", "Beginner", "Intermediate", "Advanced")),
    CERTIFICATIONS("certifications", "name", text("name", 120, true), text("issuer", 120, false), link("link")),
    PROJECTS("projects", "deadline", text("name", 120, true), text("description", 10000, false),
        text("problem_statement", 10000, false), text("tech_stack", 240, false), link("repository_link"), date("deadline", false),
        choice("status", "Planned", "In progress", "Completed"), integer("progress", 0, 100, true)),
    NOTES("notes", "id DESC", text("title", 120, true), text("category", 120, false), text("content", 30000, true)),
    TRANSACTIONS("transactions", "transaction_date DESC", choice("type", "Income", "Expense"),
        decimal("amount", "0.01", "9999999999.99", true), text("category", 120, true),
        date("transaction_date", true), text("description", 10000, false)),
    BUDGETS("budgets", "month DESC", month("month"), decimal("amount", "0", "9999999999.99", true)),
    GOALS("goals", "deadline", text("title", 120, true), text("description", 10000, false),
        date("deadline", false), integer("progress", 0, 100, true), choice("status", "In progress", "Completed"));

    final String table;
    final String order;
    final List<Field> fields;

    RecordType(String table, String order, Field... fields) {
        this.table = table;
        this.order = order;
        this.fields = List.of(fields);
    }

    static RecordType fromPath(String path) {
        return Arrays.stream(values()).filter(type -> type.table.equals(path)).findFirst()
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Module not found."));
    }

    Map<String, Object> validate(Map<String, Object> input) {
        Map<String, Object> validated = new LinkedHashMap<>();
        for (Field field : fields) validated.put(field.name(), field.value(input.get(field.name())));
        if (this == SUBJECTS && (long) validated.get("attended_classes") > (long) validated.get("total_classes")) {
            throw invalid("Attended classes cannot exceed total classes.");
        }
        if (this == GOALS) {
            if ("Completed".equals(validated.get("status"))) validated.put("progress", 100);
            if (((Number) validated.get("progress")).intValue() == 100) validated.put("status", "Completed");
        }
        return validated;
    }

    private record Field(String name, boolean required, java.util.function.Function<String, Object> parse) {
        Object value(Object raw) {
            String label = name.replace('_', ' ');
            if (raw == null || raw instanceof String str && str.isBlank()) {
                if (required) throw invalid("Enter a value for " + label + ".");
                return null;
            }
            try {
                if (!(raw instanceof String || raw instanceof Number || raw instanceof java.time.temporal.TemporalAccessor)) throw new IllegalArgumentException();
                return parse.apply(raw.toString().strip());
            } catch (IllegalArgumentException | DateTimeException ex) {
                throw invalid("Check the value for " + label + ".");
            }
        }
    }

    static ResponseStatusException invalid(String message) { return new ResponseStatusException(HttpStatus.BAD_REQUEST, message); }

    private static Field text(String name, int length, boolean required) {
        return new Field(name, required, value -> {
            if (value.length() > length || value.indexOf(0) >= 0) throw new IllegalArgumentException();
            return value;
        });
    }

    private static Field integer(String name, long min, long max, boolean required) {
        return new Field(name, required, value -> {
            long number = Long.parseLong(value);
            if (number < min || number > max) throw new IllegalArgumentException();
            return number;
        });
    }

    private static Field decimal(String name, String min, String max, boolean required) {
        return new Field(name, required, value -> {
            BigDecimal number = new BigDecimal(value);
            if (number.scale() > 2 || number.compareTo(new BigDecimal(min)) < 0 || number.compareTo(new BigDecimal(max)) > 0) {
                throw new IllegalArgumentException();
            }
            return number;
        });
    }

    private static Field choice(String name, String... options) {
        return new Field(name, true, value -> {
            if (!List.of(options).contains(value)) throw new IllegalArgumentException();
            return value;
        });
    }

    private static Field date(String name, boolean required) {
        return new Field(name, required, value -> {
            LocalDate date = LocalDate.parse(value);
            if (date.getYear() < 1900 || date.getYear() > 2200) throw new IllegalArgumentException();
            return date;
        });
    }

    private static Field time(String name) { return new Field(name, false, LocalTime::parse); }

    private static Field month(String name) {
        return new Field(name, true, value -> {
            LocalDate date = YearMonth.parse(value).atDay(1);
            if (date.getYear() < 1900 || date.getYear() > 2200) throw new IllegalArgumentException();
            return date;
        });
    }

    private static Field link(String name) {
        return new Field(name, false, value -> {
            URI uri = URI.create(value);
            if (value.length() > 500 || uri.getHost() == null || uri.getUserInfo() != null ||
                !Set.of("http", "https").contains(uri.getScheme())) throw new IllegalArgumentException();
            return uri.toString();
        });
    }
}
