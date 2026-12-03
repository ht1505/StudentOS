package com.studentos;

import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.time.*;
import java.util.Locale;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.*;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/core")
class AccountController {
    private final StudentRepository students;
    private final BCryptPasswordEncoder passwords;
    private final JwtEncoder jwt;
    private final Clock clock;
    private final String dummyPassword;

    AccountController(StudentRepository students, BCryptPasswordEncoder passwords, JwtEncoder jwt, Clock clock) {
        this.students = students;
        this.passwords = passwords;
        this.jwt = jwt;
        this.clock = clock;
        this.dummyPassword = passwords.encode("unused-password-for-unknown-emails");
    }

    record Credentials(@NotBlank @Email @Size(max = 254) String email, @NotBlank @Size(min = 8, max = 72) String password) {}
    record Registration(@NotBlank @Size(max = 120) String name, @NotNull @Valid Credentials credentials) {}
    record Profile(@NotBlank @Size(max = 120) String name, @NotNull @Size(max = 160) String university,
                   @NotNull @Size(max = 120) String degree, @NotNull @Size(max = 120) String branch,
                   @Min(1) @Max(20) Integer semester, @Min(1900) @Max(2200) Integer graduationYear,
                   @NotNull @DecimalMin("0.01") @DecimalMax("100") @Digits(integer = 3, fraction = 2) BigDecimal minAttendance,
                   @NotNull @Size(max = 120) String targetRole) {}
    record Account(String email, boolean demoLoaded, String timeZone, Profile profile) {}
    record Session(String token, Account account) {}

    @GetMapping("/health")
    java.util.Map<String, String> health() { return java.util.Map.of("status", "ok"); }

    @PostMapping("/auth/register")
    @ResponseStatus(HttpStatus.CREATED)
    Session register(@Valid @RequestBody Registration registration) {
        Credentials credentials = registration.credentials();
        checkPasswordLength(credentials.password());
        String email = credentials.email().strip().toLowerCase(Locale.ROOT);
        if (students.findByEmail(email).isPresent()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "An account already uses that email.");
        }
        Student student = students.saveAndFlush(new Student(email, passwords.encode(credentials.password()), registration.name().strip()));
        return session(student);
    }

    @PostMapping("/auth/login")
    Session login(@Valid @RequestBody Credentials credentials) {
        checkPasswordLength(credentials.password());
        Student student = students.findByEmail(credentials.email().strip().toLowerCase(Locale.ROOT)).orElse(null);
        boolean matches = passwords.matches(credentials.password(), student == null ? dummyPassword : student.passwordHash);
        if (student == null || !matches) throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Email or password is incorrect.");
        return session(student);
    }

    @GetMapping("/profile")
    Account read(@AuthenticationPrincipal Jwt token) { return account(students.findById(owner(token)).orElseThrow()); }

    @PutMapping("/profile")
    @Transactional
    Account update(@AuthenticationPrincipal Jwt token, @Valid @RequestBody Profile profile) {
        Student student = students.lockById(owner(token)).orElseThrow();
        student.name = profile.name().strip();
        student.university = profile.university().strip();
        student.degree = profile.degree().strip();
        student.branch = profile.branch().strip();
        student.semester = profile.semester();
        student.graduationYear = profile.graduationYear();
        student.minAttendance = profile.minAttendance();
        student.targetRole = profile.targetRole().strip();
        return account(student);
    }

    static long owner(Jwt token) { return Long.parseLong(token.getSubject()); }

    private Session session(Student student) {
        Instant now = Instant.now();
        JwtClaimsSet claims = JwtClaimsSet.builder().issuer(SecurityConfig.ISSUER)
            .subject(student.id.toString()).issuedAt(now).expiresAt(now.plus(Duration.ofHours(8))).build();
        String token = jwt.encode(JwtEncoderParameters.from(JwsHeader.with(MacAlgorithm.HS256).build(), claims)).getTokenValue();
        return new Session(token, account(student));
    }

    private Account account(Student s) {
        return new Account(s.email, s.demoLoaded, clock.getZone().getId(), new Profile(s.name, s.university, s.degree, s.branch,
            s.semester, s.graduationYear, s.minAttendance, s.targetRole));
    }

    private void checkPasswordLength(String password) {
        if (password.getBytes(StandardCharsets.UTF_8).length > 72) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Password must fit in 72 UTF-8 bytes.");
        }
    }
}
