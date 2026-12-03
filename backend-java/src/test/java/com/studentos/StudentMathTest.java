package com.studentos;

import java.math.BigDecimal;
import java.util.List;
import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.*;

class StudentMathTest {
    @Test
    void sgpaWeightsCreditsAndIgnoresEmptyTerms() {
        assertEquals(new BigDecimal("8.67"), StudentMath.gradeAverage(new BigDecimal("52"), new BigDecimal("6")));
        assertNull(StudentMath.gradeAverage(BigDecimal.ZERO, BigDecimal.ZERO));
        assertEquals(new BigDecimal("0.00"), StudentMath.gradeAverage(BigDecimal.ZERO, BigDecimal.ONE));
    }

    @Test
    void cgpaUsesTotalCreditsAcrossUnevenSemesters() {
        // A 6-credit term with 52 points and a 4-credit term with 28 points.
        assertEquals(new BigDecimal("8.00"), StudentMath.gradeAverage(new BigDecimal("80"), BigDecimal.TEN));
    }

    @Test
    void targetRoundsUpAndShowsUnachievableTargets() {
        assertEquals(new BigDecimal("9.87"), StudentMath.requiredSgpa(new BigDecimal("80"), BigDecimal.TEN,
            new BigDecimal("3"), new BigDecimal("8.43")));
        assertTrue(StudentMath.requiredSgpa(new BigDecimal("80"), BigDecimal.TEN, BigDecimal.ONE, BigDecimal.TEN)
            .compareTo(BigDecimal.TEN) > 0);
        assertEquals(0, BigDecimal.ZERO.compareTo(StudentMath.requiredSgpa(new BigDecimal("80"),
            BigDecimal.TEN, BigDecimal.ONE, BigDecimal.ONE)));
    }

    @Test
    void attendanceRoundsRecoveryUpAndAllowableAbsencesDown() {
        BigDecimal minimum = new BigDecimal("75");
        var recovery = StudentMath.attendance(14, 20, minimum);
        assertEquals(new BigDecimal("70.00"), recovery.percentage());
        assertEquals(4L, recovery.mustAttend());
        assertEquals(4L, StudentMath.attendance(18, 20, minimum).canMiss());
        assertEquals(0L, StudentMath.attendance(15, 20, minimum).canMiss());
        assertNull(StudentMath.attendance(19, 20, new BigDecimal("100")).mustAttend());
        assertNull(StudentMath.attendance(0, 0, minimum).percentage());
    }

    @Test
    void eligibilityUsesMinimumGradeAndCaseInsensitiveSkills() {
        var missing = StudentMath.eligibility(new BigDecimal("8.5"), new BigDecimal("8.5"), " java, SQL\nGit ", List.of("Java", "git"));
        assertTrue(missing.cgpaMet());
        assertFalse(missing.eligible());
        assertEquals(List.of("SQL"), missing.missingSkills());
        assertTrue(StudentMath.eligibility(null, null, " Java ", List.of("java")).eligible());
        assertFalse(StudentMath.eligibility(null, BigDecimal.ONE, null, List.of()).eligible());
    }

    @Test
    void durationUsesRecentRatiosAndFallsBackWithoutSamples() {
        assertEquals(100, StudentMath.recommend(100, List.of()));
        List<StudentMath.Duration> history = List.of(new StudentMath.Duration(60, 90), new StudentMath.Duration(60, 30));
        assertEquals(117, StudentMath.recommend(100, history));
        assertEquals(100000, StudentMath.recommend(100000, history));
    }
}
