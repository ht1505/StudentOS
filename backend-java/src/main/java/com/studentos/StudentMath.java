package com.studentos;

import java.math.*;
import java.util.*;
import java.util.stream.Collectors;

final class StudentMath {
    private StudentMath() {}

    record Attendance(BigDecimal percentage, long canMiss, Long mustAttend) {}
    record Eligibility(boolean eligible, boolean cgpaMet, List<String> missingSkills) {}
    record Duration(int estimated, int actual) {}

    static BigDecimal gradeAverage(BigDecimal points, BigDecimal credits) {
        return credits.signum() == 0 ? null : points.divide(credits, 2, RoundingMode.HALF_UP);
    }

    static BigDecimal requiredSgpa(BigDecimal points, BigDecimal completed, BigDecimal next, BigDecimal target) {
        return target.multiply(completed.add(next)).subtract(points)
            .divide(next, 2, RoundingMode.CEILING).max(BigDecimal.ZERO);
    }

    static Attendance attendance(long attended, long total, BigDecimal minimum) {
        BigDecimal percentage = total == 0 ? null : BigDecimal.valueOf(attended * 100L)
            .divide(BigDecimal.valueOf(total), 2, RoundingMode.HALF_UP);
        BigDecimal points = BigDecimal.valueOf(attended * 100L);
        BigDecimal gap = minimum.multiply(BigDecimal.valueOf(total)).subtract(points);
        if (gap.signum() <= 0) {
            long canMiss = points.divide(minimum, 0, RoundingMode.FLOOR).longValueExact() - total;
            return new Attendance(percentage, canMiss, 0L);
        }
        BigDecimal improvement = BigDecimal.valueOf(100).subtract(minimum);
        Long mustAttend = improvement.signum() == 0 ? null : gap.divide(improvement, 0, RoundingMode.CEILING).longValueExact();
        return new Attendance(percentage, 0, mustAttend);
    }

    static Eligibility eligibility(BigDecimal cgpa, BigDecimal minimum, String skills, List<String> owned) {
        Set<String> known = owned.stream().map(String::strip).map(s -> s.toLowerCase(Locale.ROOT)).collect(Collectors.toSet());
        List<String> gap = (skills == null ? List.<String>of() : Arrays.stream(skills.split("[,\n]")).map(String::strip)
            .filter(s -> !s.isEmpty()).distinct().filter(s -> !known.contains(s.toLowerCase(Locale.ROOT))).toList());
        boolean cgpaMet = minimum == null || minimum.signum() == 0 || cgpa != null && cgpa.compareTo(minimum) >= 0;
        return new Eligibility(cgpaMet && gap.isEmpty(), cgpaMet, gap);
    }

    static int recommend(int estimate, List<Duration> newestFirst) {
        double weightedRatios = 0;
        int weights = 0;
        for (int i = 0; i < newestFirst.size(); i++) {
            Duration duration = newestFirst.get(i);
            int weight = newestFirst.size() - i;
            weightedRatios += weight * ((double) duration.actual / duration.estimated);
            weights += weight;
        }
        if (weights == 0) return estimate;
        return Math.toIntExact(Math.clamp(Math.round(estimate * weightedRatios / weights), 1L, 100000L));
    }
}
