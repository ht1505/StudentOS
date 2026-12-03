package com.studentos;

import java.math.BigDecimal;
import java.time.*;
import java.util.*;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/core")
class SummaryController {
    private final SummaryService summary;
    private final RecordRepository records;
    private final Clock clock;

    SummaryController(SummaryService summary, RecordRepository records, Clock clock) {
        this.summary = summary;
        this.records = records;
        this.clock = clock;
    }

    @GetMapping("/dashboard")
    SummaryService.Dashboard dashboard(@AuthenticationPrincipal Jwt jwt) { return summary.dashboard(AccountController.owner(jwt)); }

    @GetMapping("/academics/summary")
    SummaryService.Academic academics(@AuthenticationPrincipal Jwt jwt) { return summary.academics(AccountController.owner(jwt)); }

    @GetMapping("/academics/target")
    SummaryService.Target target(@AuthenticationPrincipal Jwt jwt, @RequestParam BigDecimal cgpa, @RequestParam BigDecimal credits) {
        return summary.target(AccountController.owner(jwt), cgpa, credits);
    }

    @GetMapping("/attendance/summary")
    SummaryService.AttendanceSummary attendance(@AuthenticationPrincipal Jwt jwt) { return summary.attendance(AccountController.owner(jwt)); }

    @GetMapping("/finance/summary")
    SummaryService.Finance finance(@AuthenticationPrincipal Jwt jwt, @RequestParam(required = false) YearMonth month) {
        if (month != null && (month.getYear() < 1900 || month.getYear() > 2200)) throw RecordType.invalid("Select a valid month.");
        return summary.finance(AccountController.owner(jwt), month == null ? YearMonth.now(clock) : month);
    }

    @GetMapping("/placements/{id}/eligibility")
    StudentMath.Eligibility eligibility(@AuthenticationPrincipal Jwt jwt, @PathVariable long id) {
        return summary.eligibility(AccountController.owner(jwt), id);
    }

    @GetMapping("/tasks/recommendation")
    SummaryService.Recommendation recommendation(@AuthenticationPrincipal Jwt jwt, @RequestParam int estimate,
                                                 @RequestParam(required = false) Long taskId) {
        return summary.recommend(AccountController.owner(jwt), estimate, taskId);
    }

    @GetMapping("/tasks/pending")
    List<Map<String, Object>> tasks(@AuthenticationPrincipal Jwt jwt) {
        return summary.pending(AccountController.owner(jwt)).stream().limit(25).toList();
    }

    @GetMapping("/schedule/upcoming")
    List<Map<String, Object>> events(@AuthenticationPrincipal Jwt jwt) {
        return summary.upcoming(AccountController.owner(jwt)).stream().limit(25).toList();
    }

    @GetMapping("/placements/applications")
    List<Map<String, Object>> applications(@AuthenticationPrincipal Jwt jwt) {
        return records.list(RecordType.PLACEMENTS, AccountController.owner(jwt)).stream()
            .filter(row -> !"Interested".equals(row.get("status"))).limit(25).toList();
    }
}
