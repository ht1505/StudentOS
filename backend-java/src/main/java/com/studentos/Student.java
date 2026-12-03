package com.studentos;

import jakarta.persistence.*;
import java.math.BigDecimal;

@Entity
@Table(name = "students")
public class Student {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    Long id;
    String email;
    String passwordHash;
    String name;
    String university = "";
    String degree = "";
    String branch = "";
    Integer semester;
    Integer graduationYear;
    BigDecimal minAttendance = new BigDecimal("75.00");
    String targetRole = "";
    boolean demoLoaded;

    protected Student() {}

    Student(String email, String passwordHash, String name) {
        this.email = email;
        this.passwordHash = passwordHash;
        this.name = name;
    }
}
