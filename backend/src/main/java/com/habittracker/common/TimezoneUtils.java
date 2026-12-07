package com.habittracker.common;

import java.time.ZoneId;

/**
 * Resolves a client-supplied timezone identifier with safe fallback to the JVM default.
 */
public final class TimezoneUtils {

    private TimezoneUtils() {
    }

    public static ZoneId resolveZoneId(String queryTimezone, String headerTimezone) {
        String candidate = (queryTimezone != null && !queryTimezone.trim().isEmpty())
                ? queryTimezone
                : headerTimezone;
        if (candidate == null || candidate.trim().isEmpty()) {
            return ZoneId.systemDefault();
        }
        try {
            return ZoneId.of(candidate.trim());
        } catch (Exception e) {
            return ZoneId.systemDefault();
        }
    }
}
