package com.habittracker.habit.dto;

import com.habittracker.habit.FrequencyType;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.Instant;
import java.time.LocalDate;
import java.util.List;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class BackupPayloadDto {

    private int version;
    private Instant exportedAt;

    @NotNull(message = "Habits list is required")
    @Valid
    private List<BackupHabitDto> habits;

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class BackupHabitDto {
        @NotBlank(message = "Habit name is required")
        private String name;
        private String description;
        @NotNull(message = "Frequency type is required")
        private FrequencyType frequencyType;
        private String daysOfWeek;
        private String targetTime;
        private String color;
        private boolean archived;
        private Instant createdAt;
        private List<BackupLogDto> logs;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class BackupLogDto {
        @NotNull(message = "Log date is required")
        private LocalDate logDate;
        private boolean completed;
        private String note;
    }
}
