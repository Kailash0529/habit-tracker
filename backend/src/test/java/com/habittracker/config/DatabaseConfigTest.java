package com.habittracker.config;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.*;

class DatabaseConfigTest {

    @Test
    @DisplayName("Converts Neon postgresql:// URI and strips channel_binding parameter")
    void shouldParseNeonConnectionString() {
        String neonUrl = "postgresql://neondb_owner:secret123@ep-sample-123.us-west-2.aws.neon.tech/neondb?sslmode=require&channel_binding=require";

        DatabaseConfig.ParsedConnection parsed = DatabaseConfig.parseConnectionUrl(
                neonUrl, "habituser", "habitpassword", "localhost", 5432, "habittracker");

        assertEquals(
                "jdbc:postgresql://ep-sample-123.us-west-2.aws.neon.tech:5432/neondb?sslmode=require",
                parsed.jdbcUrl());
        assertEquals("neondb_owner", parsed.username());
        assertEquals("secret123", parsed.password());
    }

    @Test
    @DisplayName("Passes through jdbc: URLs unchanged")
    void shouldPreserveJdbcUrl() {
        String jdbcUrl = "jdbc:postgresql://localhost:5432/habittracker?sslmode=disable";

        DatabaseConfig.ParsedConnection parsed = DatabaseConfig.parseConnectionUrl(
                jdbcUrl, "habituser", "habitpassword", "localhost", 5432, "habittracker");

        assertEquals(jdbcUrl, parsed.jdbcUrl());
        assertEquals("habituser", parsed.username());
        assertEquals("habitpassword", parsed.password());
    }
}
