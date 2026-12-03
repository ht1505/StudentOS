package com.studentos;

import java.sql.SQLException;
import java.util.Map;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.*;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;
import org.springframework.web.server.ResponseStatusException;

@RestControllerAdvice
class ApiErrors {
    @ExceptionHandler(ResponseStatusException.class)
    ResponseEntity<Map<String, String>> request(ResponseStatusException error) {
        return response(error.getStatusCode(), error.getReason() == null ? "Request failed." : error.getReason());
    }

    @ExceptionHandler(MethodArgumentNotValidException.class)
    ResponseEntity<Map<String, String>> invalid(MethodArgumentNotValidException error) {
        var field = error.getBindingResult().getFieldErrors().getFirst();
        return response(HttpStatus.BAD_REQUEST, field.getField() + " " + field.getDefaultMessage() + ".");
    }

    @ExceptionHandler({HttpMessageNotReadableException.class, MethodArgumentTypeMismatchException.class})
    ResponseEntity<Map<String, String>> malformed() {
        return response(HttpStatus.BAD_REQUEST, "Check your input and try again.");
    }

    @ExceptionHandler(DataIntegrityViolationException.class)
    ResponseEntity<Map<String, String>> constraint(DataIntegrityViolationException error) {
        if (error.getMostSpecificCause() instanceof SQLException sql) {
            if ("23505".equals(sql.getSQLState())) {
                return response(HttpStatus.CONFLICT, "A record with that value already exists.");
            }
            if ("23503".equals(sql.getSQLState())) {
                return response(HttpStatus.BAD_REQUEST, "Select a record from your own account.");
            }
        }
        return response(HttpStatus.BAD_REQUEST, "The record contains an invalid value.");
    }

    private ResponseEntity<Map<String, String>> response(HttpStatusCode status, String message) {
        return ResponseEntity.status(status).body(Map.of("message", message));
    }
}
