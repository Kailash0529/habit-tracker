package com.habittracker.admin;

import com.habittracker.admin.dto.AdminOverviewDto;
import com.habittracker.admin.dto.AdminUserAccountDto;
import com.habittracker.admin.dto.AdminUserStatusDto;
import com.habittracker.common.exception.ResourceNotFoundException;
import com.habittracker.habit.*;
import com.habittracker.user.Role;
import com.habittracker.user.User;
import com.habittracker.user.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.ZoneId;
import java.util.*;

/**
 * Provides privacy-preserving administrator analytics and account status management.
 * Never exposes user PII (name/email) or individual habit details.
 */
@Service
@RequiredArgsConstructor
public class AdminService {

    private final UserRepository userRepository;
    private final HabitRepository habitRepository;
    private final HabitLogRepository habitLogRepository;
    private final StreakCalculator streakCalculator;

    @Transactional(readOnly = true)
    public AdminOverviewDto getOverview(ZoneId zoneId) {
        ZoneId effectiveZone = zoneId != null ? zoneId : ZoneId.systemDefault();
        LocalDate today = LocalDate.now(effectiveZone);

        List<User> users = userRepository.findAll();
        List<Habit> habits = habitRepository.findAllByDeletedAtIsNull();
        List<HabitLog> logs = habitLogRepository.findAll();

        Map<Long, Long> habitToUser = new HashMap<>();
        long activeHabits = 0;
        for (Habit habit : habits) {
            habitToUser.put(habit.getId(), habit.getUserId());
            if (!habit.isArchived()) {
                activeHabits++;
            }
        }

        Set<Long> activeTodayUserIds = new HashSet<>();
        for (User user : users) {
            if (user.isActive() && user.getLastLoginAt() != null) {
                LocalDate loginDate = user.getLastLoginAt().atZone(effectiveZone).toLocalDate();
                if (today.equals(loginDate)) {
                    activeTodayUserIds.add(user.getId());
                }
            }
        }

        long totalCheckInsToday = 0;
        long totalCompletedCheckIns = 0;
        for (HabitLog log : logs) {
            if (log.isCompleted() && habitToUser.containsKey(log.getHabitId())) {
                totalCompletedCheckIns++;
                if (today.equals(log.getLogDate())) {
                    totalCheckInsToday++;
                    activeTodayUserIds.add(habitToUser.get(log.getHabitId()));
                }
            }
        }

        long activeUsers = users.stream().filter(User::isActive).count();
        long adminUsers = users.stream().filter(u -> u.getRole() == Role.ADMIN).count();

        return AdminOverviewDto.builder()
                .totalUsers(users.size())
                .activeUsers(activeUsers)
                .inactiveUsers(users.size() - activeUsers)
                .adminUsers(adminUsers)
                .activeTodayUsers(activeTodayUserIds.size())
                .totalHabits(habits.size())
                .activeHabits(activeHabits)
                .totalCheckInsToday(totalCheckInsToday)
                .totalCompletedCheckIns(totalCompletedCheckIns)
                .build();
    }

    @Transactional(readOnly = true)
    public List<AdminUserStatusDto> getUsersStatus(ZoneId zoneId, String search, String statusFilter) {
        ZoneId effectiveZone = zoneId != null ? zoneId : ZoneId.systemDefault();
        LocalDate today = LocalDate.now(effectiveZone);

        List<User> users = userRepository.findAllByOrderByCreatedAtDesc();
        List<Habit> habits = habitRepository.findAllByDeletedAtIsNull();
        List<HabitLog> logs = habitLogRepository.findAll();

        Map<Long, List<Habit>> habitsByUser = new HashMap<>();
        for (Habit habit : habits) {
            habitsByUser.computeIfAbsent(habit.getUserId(), k -> new ArrayList<>()).add(habit);
        }

        Map<Long, List<HabitLog>> logsByHabit = new HashMap<>();
        for (HabitLog log : logs) {
            logsByHabit.computeIfAbsent(log.getHabitId(), k -> new ArrayList<>()).add(log);
        }

        String normalizedSearch = search != null ? search.trim().toLowerCase() : "";
        String normalizedStatus = statusFilter != null ? statusFilter.trim().toUpperCase() : "";

        List<AdminUserStatusDto> results = new ArrayList<>();
        for (User user : users) {
            if (!normalizedSearch.isEmpty()) {
                String idLabel = ("user #" + user.getId()).toLowerCase();
                String idStr = String.valueOf(user.getId());
                String roleStr = (user.getRole() != null ? user.getRole() : Role.USER).name().toLowerCase();
                if (!idLabel.contains(normalizedSearch)
                        && !idStr.equals(normalizedSearch)
                        && !roleStr.contains(normalizedSearch)) {
                    continue;
                }
            }

            AdminUserStatusDto dto = buildUserStatusDto(
                    user,
                    habitsByUser.getOrDefault(user.getId(), Collections.emptyList()),
                    logsByHabit,
                    today,
                    effectiveZone
            );

            if (!normalizedStatus.isEmpty() && !"ALL".equals(normalizedStatus)
                    && !normalizedStatus.equals(dto.getActivityStatus())) {
                continue;
            }

            results.add(dto);
        }

        return results;
    }

    @Transactional
    public AdminUserAccountDto updateUserStatus(Long targetUserId, boolean active, Long actorUserId) {
        if (targetUserId.equals(actorUserId) && !active) {
            throw new IllegalArgumentException("You cannot deactivate your own admin account");
        }
        User user = userRepository.findById(targetUserId)
                .orElseThrow(() -> new ResourceNotFoundException("User not found with id: " + targetUserId));
        user.setActive(active);
        return toAccountDto(userRepository.save(user));
    }

    @Transactional
    public AdminUserAccountDto updateUserRole(Long targetUserId, Role role, Long actorUserId) {
        if (targetUserId.equals(actorUserId) && role != Role.ADMIN) {
            throw new IllegalArgumentException("You cannot remove your own admin role");
        }
        User user = userRepository.findById(targetUserId)
                .orElseThrow(() -> new ResourceNotFoundException("User not found with id: " + targetUserId));
        user.setRole(role);
        return toAccountDto(userRepository.save(user));
    }

    private AdminUserAccountDto toAccountDto(User user) {
        return AdminUserAccountDto.builder()
                .id(user.getId())
                .role(user.getRole() != null ? user.getRole() : Role.USER)
                .active(user.isActive())
                .createdAt(user.getCreatedAt())
                .lastLoginAt(user.getLastLoginAt())
                .build();
    }

    private AdminUserStatusDto buildUserStatusDto(
            User user,
            List<Habit> userHabits,
            Map<Long, List<HabitLog>> logsByHabit,
            LocalDate today,
            ZoneId effectiveZone) {

        int totalHabits = userHabits.size();
        int activeHabits = 0;
        int archivedHabits = 0;
        int todayScheduledCount = 0;
        int todayCompletedCount = 0;
        long totalCompletedLogs = 0;
        LocalDate lastActivityDate = null;

        for (Habit habit : userHabits) {
            if (habit.isArchived()) {
                archivedHabits++;
            } else {
                activeHabits++;
            }

            List<HabitLog> habitLogs = logsByHabit.getOrDefault(habit.getId(), Collections.emptyList());
            boolean completedToday = false;

            for (HabitLog log : habitLogs) {
                if (log.isCompleted()) {
                    totalCompletedLogs++;
                    if (lastActivityDate == null || log.getLogDate().isAfter(lastActivityDate)) {
                        lastActivityDate = log.getLogDate();
                    }
                    if (today.equals(log.getLogDate())) {
                        completedToday = true;
                    }
                }
            }

            if (!habit.isArchived() && streakCalculator.isScheduled(habit, today)) {
                todayScheduledCount++;
                if (completedToday) {
                    todayCompletedCount++;
                }
            }
        }

        double todayRate = todayScheduledCount > 0
                ? Math.round(((double) todayCompletedCount / todayScheduledCount) * 1000.0) / 10.0
                : 0.0;

        String activityStatus = resolveActivityStatus(user, lastActivityDate, today, effectiveZone);

        return AdminUserStatusDto.builder()
                .id(user.getId())
                .role(user.getRole() != null ? user.getRole() : Role.USER)
                .active(user.isActive())
                .activityStatus(activityStatus)
                .createdAt(user.getCreatedAt())
                .lastLoginAt(user.getLastLoginAt())
                .lastActivityDate(lastActivityDate)
                .totalHabits(totalHabits)
                .activeHabits(activeHabits)
                .archivedHabits(archivedHabits)
                .todayScheduledCount(todayScheduledCount)
                .todayCompletedCount(todayCompletedCount)
                .todayCompletionRate(todayRate)
                .totalCompletedLogs(totalCompletedLogs)
                .build();
    }

    private String resolveActivityStatus(
            User user, LocalDate lastActivityDate, LocalDate today, ZoneId zoneId) {
        if (!user.isActive()) {
            return "DEACTIVATED";
        }
        LocalDate lastLoginDate = user.getLastLoginAt() != null
                ? user.getLastLoginAt().atZone(zoneId).toLocalDate()
                : null;

        if (today.equals(lastActivityDate) || today.equals(lastLoginDate)) {
            return "ACTIVE_TODAY";
        }
        LocalDate weekAgo = today.minusDays(7);
        boolean activeThisWeek = (lastActivityDate != null && !lastActivityDate.isBefore(weekAgo))
                || (lastLoginDate != null && !lastLoginDate.isBefore(weekAgo));
        return activeThisWeek ? "RECENTLY_ACTIVE" : "IDLE";
    }
}
