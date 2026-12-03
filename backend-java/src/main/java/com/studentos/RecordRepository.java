package com.studentos;

import java.sql.*;
import java.util.*;
import java.util.stream.Collectors;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;
import org.springframework.web.server.ResponseStatusException;

@Repository
class RecordRepository {
    private final JdbcClient jdbc;
    RecordRepository(JdbcClient jdbc) { this.jdbc = jdbc; }

    List<Map<String, Object>> list(RecordType type, long owner) {
        return jdbc.sql("SELECT * FROM " + type.table + " WHERE student_id = :owner ORDER BY " + type.order + ", id")
            .param("owner", owner).query(this::row).list();
    }

    Map<String, Object> get(RecordType type, long owner, long id) {
        return jdbc.sql("SELECT * FROM " + type.table + " WHERE student_id = :owner AND id = :id")
            .param("owner", owner).param("id", id).query(this::row).optional().orElseThrow(RecordRepository::missing);
    }

    Map<String, Object> create(RecordType type, long owner, Map<String, Object> input) {
        var fields = type.validate(input);
        String columns = String.join(", ", fields.keySet());
        String values = fields.keySet().stream().map(key -> ":" + key).collect(Collectors.joining(", "));
        return jdbc.sql("INSERT INTO " + type.table + " (student_id, " + columns + ") VALUES (:owner, " + values + ") RETURNING *")
            .param("owner", owner).params(fields).query(this::row).single();
    }

    Map<String, Object> update(RecordType type, long owner, long id, Map<String, Object> input) {
        var fields = type.validate(input);
        String assignments = fields.keySet().stream().map(key -> key + " = :" + key).collect(Collectors.joining(", "));
        if (type == RecordType.TASKS) assignments += ", updated_at = now()";
        return jdbc.sql("UPDATE " + type.table + " SET " + assignments + " WHERE student_id = :owner AND id = :id RETURNING *")
            .param("owner", owner).param("id", id).params(fields).query(this::row).optional().orElseThrow(RecordRepository::missing);
    }

    void delete(RecordType type, long owner, long id) {
        int rows = jdbc.sql("DELETE FROM " + type.table + " WHERE student_id = :owner AND id = :id")
            .param("owner", owner).param("id", id).update();
        if (rows == 0) throw missing();
    }

    private Map<String, Object> row(ResultSet rs, int unused) throws SQLException {
        Map<String, Object> record = new LinkedHashMap<>();
        var columns = rs.getMetaData();
        for (int i = 1; i <= columns.getColumnCount(); i++) {
            String name = columns.getColumnLabel(i);
            if ("student_id".equals(name)) continue;
            Object value = rs.getObject(i);
            if (value instanceof java.sql.Date date) value = date.toLocalDate();
            if (value instanceof Time time) value = time.toLocalTime().toString();
            if (value instanceof Timestamp timestamp) value = timestamp.toInstant();
            record.put(name, value);
        }
        return record;
    }

    private static ResponseStatusException missing() { return new ResponseStatusException(HttpStatus.NOT_FOUND, "Record not found."); }
}
