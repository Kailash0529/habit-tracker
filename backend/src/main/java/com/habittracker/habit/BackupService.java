package com.habittracker.habit;

import com.habittracker.habit.dto.BackupPayloadDto;
import com.habittracker.habit.dto.BackupRestoreSummaryDto;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.*;

/**
 * Exports and idempotently restores a user's habits and check-in logs.
 */
@Service
@RequiredArgsConstructor
public class BackupService {

    private static final int BACKUP_FORMAT_VERSION = 1;

    private final HabitRepository habitRepository;
    private final HabitLogRepository habitLogRepository;

    @Transactional(readOnly = true)
    public BackupPayloadDto exportUserBackup(Long userId) {
        List<Habit> habits = habitRepository.findAllByUserIdAndDeletedAtIsNullOrderByCreatedAtDesc(userId);
        Map<Long, List<HabitLog>> logsByHabit = new HashMap<>();

        if (!habits.isEmpty()) {
            List<Long> habitIds = habits.stream().map(Habit::getId).toList();
            for (HabitLog log : habitLogRepository.findAllByHabitIdInOrderByLogDateAsc(habitIds)) {
                logsByHabit.computeIfAbsent(log.getHabitId(), k -> new ArrayList<>()).add(log);
            }
        }

        List<BackupPayloadDto.BackupHabitDto> backupHabits = habits.stream()
                .map(h -> BackupPayloadDto.BackupHabitDto.builder()
                        .name(h.getName())
                        .description(h.getDescription())
                        .frequencyType(h.getFrequencyType())
                        .daysOfWeek(h.getDaysOfWeek())
                        .targetTime(h.getTargetTime())
                        .color(h.getColor())
                        .archived(h.isArchived())
                        .createdAt(h.getCreatedAt())
                        .logs(logsByHabit.getOrDefault(h.getId(), Collections.emptyList()).stream()
                                .map(l -> BackupPayloadDto.BackupLogDto.builder()
                                        .logDate(l.getLogDate())
                                        .completed(l.isCompleted())
                                        .note(l.getNote())
                                        .build())
                                .toList())
                        .build())
                .toList();

        return BackupPayloadDto.builder()
                .version(BACKUP_FORMAT_VERSION)
                .exportedAt(Instant.now())
                .habits(backupHabits)
                .build();
    }

    @Transactional
    public BackupRestoreSummaryDto importUserBackup(Long userId, BackupPayloadDto payload) {
        List<Habit> existingHabits = habitRepository.findAllByUserIdOrderByCreatedAtDesc(userId);
        Map<String, Habit> existingByKey = new HashMap<>();
        for (Habit h : existingHabits) {
            existingByKey.putIfAbsent(buildHabitKey(h.getName(), h.getFrequencyType()), h);
        }

        int habitsCreated = 0;
        int habitsMatched = 0;
        int logsRestored = 0;

        for (BackupPayloadDto.BackupHabitDto item : payload.getHabits()) {
            String key = buildHabitKey(item.getName(), item.getFrequencyType());
            Habit target = existingByKey.get(key);

            if (target == null) {
                target = habitRepository.save(Habit.builder()
                        .userId(userId)
                        .name(item.getName().trim())
                        .description(item.getDescription())
                        .frequencyType(item.getFrequencyType())
                        .daysOfWeek(item.getDaysOfWeek())
                        .targetTime(item.getTargetTime())
                        .color(item.getColor() != null ? item.getColor() : "#10B981")
                        .archived(item.isArchived())
                        .createdAt(item.getCreatedAt() != null ? item.getCreatedAt() : Instant.now())
                        .build());
                existingByKey.put(key, target);
                habitsCreated++;
            } else {
                if (target.getDeletedAt() != null) {
                    target.setDeletedAt(null);
                    target = habitRepository.save(target);
                }
                habitsMatched++;
            }

            if (item.getLogs() == null || item.getLogs().isEmpty()) {
                continue;
            }

            List<HabitLog> existingLogs = habitLogRepository.findAllByHabitIdOrderByLogDateAsc(target.getId());
            Map<java.time.LocalDate, HabitLog> logByDate = new HashMap<>();
            for (HabitLog log : existingLogs) {
                logByDate.put(log.getLogDate(), log);
            }

            List<HabitLog> toSave = new ArrayList<>();
            for (BackupPayloadDto.BackupLogDto logDto : item.getLogs()) {
                HabitLog existingLog = logByDate.get(logDto.getLogDate());
                if (existingLog == null) {
                    toSave.add(HabitLog.builder()
                            .habitId(target.getId())
                            .logDate(logDto.getLogDate())
                            .completed(logDto.isCompleted())
                            .note(logDto.getNote())
                            .build());
                    logsRestored++;
                } else if (logDto.isCompleted() && !existingLog.isCompleted()) {
                    existingLog.setCompleted(true);
                    if (logDto.getNote() != null) {
                        existingLog.setNote(logDto.getNote());
                    }
                    toSave.add(existingLog);
                    logsRestored++;
                }
            }

            if (!toSave.isEmpty()) {
                habitLogRepository.saveAll(toSave);
            }
        }

        return BackupRestoreSummaryDto.builder()
                .habitsCreated(habitsCreated)
                .habitsMatched(habitsMatched)
                .logsRestored(logsRestored)
                .build();
    }

    private String buildHabitKey(String name, FrequencyType frequencyType) {
        String normalizedName = name != null ? name.trim().toLowerCase() : "";
        String freq = frequencyType != null ? frequencyType.name() : FrequencyType.DAILY.name();
        return normalizedName + "::" + freq;
    }
}
