package com.studentos;

import java.math.BigDecimal;
import java.time.*;
import java.util.*;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;

@Service
class SummaryService {
    private final JdbcClient jdbc;
    private final RecordRepository records;
    private final StudentRepository students;
    private final Clock clock;

    SummaryService(JdbcClient jdbc, RecordRepository records, StudentRepository students, Clock clock) {
        this.jdbc = jdbc;
        this.records = records;
        this.students = students;
        this.clock = clock;
    }

    record Term(long id, String name, int term, BigDecimal credits, BigDecimal points, BigDecimal sgpa) {}
    record Academic(BigDecimal cgpa, BigDecimal gradedCredits, BigDecimal gradePoints, List<Term> semesters) {}
    record AttendanceRow(long id, String name, int total, int attended, StudentMath.Attendance result) {}
    record AttendanceSummary(BigDecimal minimum, StudentMath.Attendance overall, List<AttendanceRow> subjects) {}
    record Category(String category, BigDecimal amount) {}
    record Finance(String month, BigDecimal income, BigDecimal expenses, BigDecimal budget, BigDecimal remaining, List<Category> categories) {}
    record Dashboard(LocalDate today, Academic academic, AttendanceSummary attendance, Finance finance,
                     int pendingCount, List<Map<String, Object>> tasks, List<Map<String, Object>> events,
                     int applications, int activeProjects, int goalProgress, int goals) {}
    record Recommendation(int estimate, int recommended, int samples) {}
    record Target(BigDecimal requiredSgpa, boolean achievable) {}

    Academic academics(long owner) {
        List<Term> terms = jdbc.sql("""
            SELECT s.id, s.name, s.term,
                   coalesce(sum(u.credits) FILTER (WHERE u.grade_points IS NOT NULL), 0) credits,
                   coalesce(sum(u.credits * u.grade_points), 0) points
            FROM semesters s LEFT JOIN subjects u ON u.semester_id = s.id AND u.student_id = s.student_id
            WHERE s.student_id = :owner
            GROUP BY s.id ORDER BY s.term
            """).param("owner", owner).query((rs, i) -> {
                BigDecimal credits = rs.getBigDecimal("credits");
                BigDecimal points = rs.getBigDecimal("points");
                return new Term(rs.getLong("id"), rs.getString("name"), rs.getInt("term"), credits, points,
                    StudentMath.gradeAverage(points, credits));
            }).list();
        BigDecimal credits = terms.stream().map(Term::credits).reduce(BigDecimal.ZERO, BigDecimal::add);
        BigDecimal points = terms.stream().map(Term::points).reduce(BigDecimal.ZERO, BigDecimal::add);
        return new Academic(StudentMath.gradeAverage(points, credits), credits, points, terms);
    }

    Target target(long owner, BigDecimal cgpa, BigDecimal credits) {
        if (cgpa.signum() < 0 || cgpa.compareTo(BigDecimal.TEN) > 0 || credits.signum() <= 0 ||
            credits.compareTo(BigDecimal.valueOf(1000)) > 0 || credits.scale() > 2 || cgpa.scale() > 2) {
            throw RecordType.invalid("Enter a target CGPA from 0 to 10 and positive upcoming credits.");
        }
        Academic academic = academics(owner);
        BigDecimal needed = StudentMath.requiredSgpa(academic.gradePoints, academic.gradedCredits, credits, cgpa);
        return new Target(needed, needed.compareTo(BigDecimal.TEN) <= 0);
    }

    AttendanceSummary attendance(long owner) {
        BigDecimal minimum = students.findById(owner).orElseThrow().minAttendance;
        List<AttendanceRow> subjects = records.list(RecordType.SUBJECTS, owner).stream().map(row -> {
            int total = ((Number) row.get("total_classes")).intValue();
            int attended = ((Number) row.get("attended_classes")).intValue();
            return new AttendanceRow(((Number) row.get("id")).longValue(), (String) row.get("name"), total, attended,
                StudentMath.attendance(attended, total, minimum));
        }).toList();
        long total = subjects.stream().mapToLong(AttendanceRow::total).sum();
        long attended = subjects.stream().mapToLong(AttendanceRow::attended).sum();
        return new AttendanceSummary(minimum, StudentMath.attendance(attended, total, minimum), subjects);
    }

    Finance finance(long owner, YearMonth month) {
        LocalDate start = month.atDay(1);
        LocalDate end = month.plusMonths(1).atDay(1);
        List<Map<String, Object>> totals = jdbc.sql("""
            SELECT type, sum(amount) AS total FROM transactions
            WHERE student_id = :owner AND transaction_date >= :start AND transaction_date < :end
            GROUP BY type
            """).param("owner", owner).param("start", start).param("end", end).query().listOfRows();
        BigDecimal income = total(totals, "Income");
        BigDecimal expenses = total(totals, "Expense");
        BigDecimal budget = jdbc.sql("SELECT amount FROM budgets WHERE student_id = :owner AND month = :start")
            .param("owner", owner).param("start", start).query(BigDecimal.class).optional().orElse(null);
        List<Category> categories = jdbc.sql("""
            SELECT category, sum(amount) AS total FROM transactions
            WHERE student_id = :owner AND type = 'Expense' AND transaction_date >= :start AND transaction_date < :end
            GROUP BY category ORDER BY total DESC, category
            """).param("owner", owner).param("start", start).param("end", end)
            .query((rs, i) -> new Category(rs.getString(1), rs.getBigDecimal(2))).list();
        return new Finance(month.toString(), income, expenses, budget, budget == null ? null : budget.subtract(expenses), categories);
    }

    List<Map<String, Object>> pending(long owner) {
        return records.list(RecordType.TASKS, owner).stream().filter(row -> !"Completed".equals(row.get("status"))).toList();
    }

    List<Map<String, Object>> upcoming(long owner) {
        LocalDate today = LocalDate.now(clock);
        return records.list(RecordType.EVENTS, owner).stream().filter(row -> !((LocalDate) row.get("event_date")).isBefore(today)).toList();
    }

    StudentMath.Eligibility eligibility(long owner, long id) {
        var placement = records.get(RecordType.PLACEMENTS, owner, id);
        return StudentMath.eligibility(academics(owner).cgpa, (BigDecimal) placement.get("minimum_cgpa"),
            (String) placement.get("required_skills"), records.list(RecordType.SKILLS, owner).stream()
                .map(skill -> (String) skill.get("name")).toList());
    }

    Recommendation recommend(long owner, int estimate, Long taskId) {
        if (estimate < 1 || estimate > 100000) throw RecordType.invalid("Estimate must be between 1 and 100000 minutes.");
        List<StudentMath.Duration> samples = jdbc.sql("""
            SELECT estimated_minutes, actual_minutes FROM tasks WHERE student_id = :owner AND status = 'Completed'
            AND estimated_minutes IS NOT NULL AND actual_minutes IS NOT NULL AND id <> :taskId
            ORDER BY updated_at DESC, id DESC LIMIT 5
            """).param("owner", owner).param("taskId", taskId == null ? 0L : taskId)
            .query((rs, i) -> new StudentMath.Duration(rs.getInt(1), rs.getInt(2))).list();
        return new Recommendation(estimate, StudentMath.recommend(estimate, samples), samples.size());
    }

    Dashboard dashboard(long owner) {
        var tasks = pending(owner);
        var goals = records.list(RecordType.GOALS, owner);
        int applications = (int) records.list(RecordType.PLACEMENTS, owner).stream().filter(row -> !"Interested".equals(row.get("status"))).count();
        int projects = (int) records.list(RecordType.PROJECTS, owner).stream().filter(row -> "In progress".equals(row.get("status"))).count();
        int progress = (int) Math.round(goals.stream().mapToInt(row -> ((Number) row.get("progress")).intValue()).average().orElse(0));
        return new Dashboard(LocalDate.now(clock), academics(owner), attendance(owner), finance(owner, YearMonth.now(clock)),
            tasks.size(), tasks.stream().limit(5).toList(), upcoming(owner).stream().limit(5).toList(),
            applications, projects, progress, goals.size());
    }

    private BigDecimal total(List<Map<String, Object>> rows, String type) {
        return rows.stream().filter(row -> type.equals(row.get("type"))).map(row -> (BigDecimal) row.get("total"))
            .findFirst().orElse(BigDecimal.ZERO);
    }
}
