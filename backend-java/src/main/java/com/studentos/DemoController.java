package com.studentos;

import java.time.*;
import java.time.temporal.TemporalAdjusters;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import static com.studentos.RecordType.*;

@RestController
@RequestMapping("/api/core/demo")
class DemoController {
    private final StudentRepository students;
    private final RecordRepository records;
    private final Clock clock;

    DemoController(StudentRepository students, RecordRepository records, Clock clock) {
        this.students = students;
        this.records = records;
        this.clock = clock;
    }

    @PostMapping
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Transactional
    void seed(@AuthenticationPrincipal Jwt jwt) {
        long owner = AccountController.owner(jwt);
        Student student = students.lockById(owner).orElseThrow();
        if (student.demoLoaded) throw new ResponseStatusException(HttpStatus.CONFLICT, "Demo data has already been added.");

        LocalDate today = LocalDate.now(clock);
        String[] courses = {"Programming Fundamentals", "Data Structures", "Database Systems", "Operating Systems", "Computer Networks", "Software Engineering"};
        for (int i = 0; i < courses.length; i++) {
            int term = i + 1;
            Map<String, Object> semester = records.list(SEMESTERS, owner).stream().filter(row -> ((Number) row.get("term")).intValue() == term)
                .findFirst().orElseGet(() -> records.create(SEMESTERS, owner, Map.of("name", "Semester " + term, "term", term)));
            records.create(SUBJECTS, owner, Map.of("semester_id", semester.get("id"), "name", courses[i], "credits", 4,
                "grade_points", new String[]{"7.50", "8.20", "8.00", "8.70", "9.00", "9.40"}[i],
                "total_classes", 40, "attended_classes", new int[]{34, 36, 35, 38, 32, 34}[i]));
        }

        addTask(owner, "Submit DBMS assignment", today.plusDays(1), "High", "Pending", 75, 0);
        addTask(owner, "Prepare for operating systems quiz", today.plusDays(3), "Medium", "In progress", 60, 0);
        addTask(owner, "Update portfolio README", today.plusDays(5), "Low", "Pending", 45, 0);
        addTask(owner, "Revise SQL joins", today.minusDays(2), "Medium", "Completed", 45, 60);
        addTask(owner, "Practice graph problems", today.minusDays(4), "Medium", "Completed", 60, 75);

        records.create(EVENTS, owner, Map.of("title", "Database Systems lecture", "type", "Lecture", "event_date", today.plusDays(1), "event_time", "10:00", "location", "Room B204"));
        records.create(EVENTS, owner, Map.of("title", "Mock technical interview", "type", "Interview", "event_date", today.plusDays(3), "event_time", "14:30", "location", "Career centre"));
        records.create(EVENTS, owner, Map.of("title", "Operating Systems quiz", "type", "Examination", "event_date", today.plusDays(4), "event_time", "09:00", "location", "Room A102"));

        records.create(PLACEMENTS, owner, Map.of("company", "Maple Logic", "role", "Backend Intern", "description", "Build APIs and write integration tests with Java and PostgreSQL.",
            "required_skills", "Java, PostgreSQL, REST APIs", "minimum_cgpa", "7.5", "deadline", today.plusDays(9), "interview_date", today.plusDays(14), "status", "Interview"));
        records.create(PLACEMENTS, owner, Map.of("company", "Harbor Systems", "role", "Graduate Engineer", "required_skills", "Java, Git",
            "minimum_cgpa", "8.0", "deadline", today.plusDays(12), "status", "Applied"));

        records.create(SKILLS, owner, Map.of("name", "Java", "type", "Technical", "proficiency", "Intermediate"));
        records.create(SKILLS, owner, Map.of("name", "Git", "type", "Technical", "proficiency", "Intermediate"));
        records.create(SKILLS, owner, Map.of("name", "Presentations", "type", "Soft", "proficiency", "Beginner"));
        records.create(CERTIFICATIONS, owner, Map.of("name", "SQL Fundamentals", "issuer", "Fictional Campus Lab"));

        records.create(PROJECTS, owner, Map.of("name", "Campus Book Exchange", "description", "A small campus marketplace for used textbooks.",
            "problem_statement", "Students need a simple way to find affordable books near campus.", "tech_stack", "React, Spring Boot, PostgreSQL",
            "deadline", today.plusDays(21), "status", "In progress", "progress", 65));
        records.create(PROJECTS, owner, Map.of("name", "Algorithm Visualizer", "tech_stack", "React", "deadline", today.plusDays(30), "status", "In progress", "progress", 30));
        records.create(NOTES, owner, Map.of("title", "SQL join revision", "category", "Database Systems", "content", "INNER JOIN returns rows with matches on both sides. A LEFT JOIN keeps every left-side row."));

        LocalDate first = today.with(TemporalAdjusters.firstDayOfMonth());
        records.create(TRANSACTIONS, owner, Map.of("type", "Income", "category", "Allowance", "transaction_date", first, "amount", "6000", "description", "Monthly allowance"));
        records.create(TRANSACTIONS, owner, Map.of("type", "Expense", "category", "Food", "transaction_date", first, "amount", "950.50", "description", "Campus meals"));
        records.create(TRANSACTIONS, owner, Map.of("type", "Expense", "category", "Transport", "transaction_date", today, "amount", "420", "description", "Travel pass"));
        records.create(TRANSACTIONS, owner, Map.of("type", "Expense", "category", "Study", "transaction_date", today, "amount", "480", "description", "Reference book"));
        boolean hasBudget = records.list(BUDGETS, owner).stream().anyMatch(row -> first.equals(row.get("month")));
        if (!hasBudget) records.create(BUDGETS, owner, Map.of("month", YearMonth.from(today), "amount", "5000"));

        records.create(GOALS, owner, Map.of("title", "Solve 50 DSA problems", "deadline", today.plusDays(30), "progress", 64, "status", "In progress"));
        records.create(GOALS, owner, Map.of("title", "Complete SQL certification", "progress", 100, "status", "Completed"));
        records.create(GOALS, owner, Map.of("title", "Build a consistent study routine", "deadline", today.plusDays(25), "progress", 40, "status", "In progress"));
        student.demoLoaded = true;
    }

    private void addTask(long owner, String title, LocalDate deadline, String priority, String status, int estimated, int actual) {
        var task = new java.util.LinkedHashMap<String, Object>(Map.of("title", title, "deadline", deadline,
            "priority", priority, "status", status, "estimated_minutes", estimated));
        if (actual > 0) task.put("actual_minutes", actual);
        records.create(TASKS, owner, task);
    }
}
