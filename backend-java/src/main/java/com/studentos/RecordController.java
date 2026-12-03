package com.studentos;

import java.util.*;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/core/records/{module}")
class RecordController {
    private final RecordRepository records;
    RecordController(RecordRepository records) { this.records = records; }

    @GetMapping
    List<Map<String, Object>> list(@AuthenticationPrincipal Jwt jwt, @PathVariable String module) {
        return records.list(RecordType.fromPath(module), AccountController.owner(jwt));
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    Map<String, Object> create(@AuthenticationPrincipal Jwt jwt, @PathVariable String module, @RequestBody Map<String, Object> input) {
        return records.create(RecordType.fromPath(module), AccountController.owner(jwt), input);
    }

    @GetMapping("/{id}")
    Map<String, Object> get(@AuthenticationPrincipal Jwt jwt, @PathVariable String module, @PathVariable long id) {
        return records.get(RecordType.fromPath(module), AccountController.owner(jwt), id);
    }

    @PutMapping("/{id}")
    Map<String, Object> update(@AuthenticationPrincipal Jwt jwt, @PathVariable String module, @PathVariable long id,
                               @RequestBody Map<String, Object> input) {
        return records.update(RecordType.fromPath(module), AccountController.owner(jwt), id, input);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void delete(@AuthenticationPrincipal Jwt jwt, @PathVariable String module, @PathVariable long id) {
        records.delete(RecordType.fromPath(module), AccountController.owner(jwt), id);
    }
}
