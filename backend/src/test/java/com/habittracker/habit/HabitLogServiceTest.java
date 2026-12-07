package com.habittracker.habit;

import com.habittracker.habit.dto.DashboardSummaryDto;
import com.habittracker.habit.dto.HabitDto;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.Spy;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.List;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class HabitLogServiceTest {

    @Mock
    private HabitRepository habitRepository;

    @Mock
    private HabitLogRepository habitLogRepository;

    @Mock
    private HabitLogMapper habitLogMapper;

    @Mock
    private HabitMapper habitMapper;

    @Spy
    private StreakCalculator streakCalculator = new StreakCalculator();

    @Spy
    private HeatmapCalculator heatmapCalculator = new HeatmapCalculator(streakCalculator);

    @InjectMocks
    private HabitLogService habitLogService;

    @Test
    @DisplayName("getDashboardSummary batch-fetches logs in a single query without N+1 queries")
    void shouldBatchFetchLogsForDashboardSummary() {
        ZoneId zoneId = ZoneId.of("Asia/Kolkata");
        LocalDate today = LocalDate.now(zoneId);
        Instant createdAt = today.minusDays(5).atStartOfDay(zoneId).toInstant();

        Habit h1 = Habit.builder()
                .id(1L)
                .userId(10L)
                .name("Morning Walk")
                .frequencyType(FrequencyType.DAILY)
                .archived(false)
                .createdAt(createdAt)
                .build();

        Habit h2 = Habit.builder()
                .id(2L)
                .userId(10L)
                .name("Read 20 mins")
                .frequencyType(FrequencyType.DAILY)
                .archived(false)
                .createdAt(createdAt)
                .build();

        when(habitRepository.findAllByUserIdAndArchivedAndDeletedAtIsNullOrderByCreatedAtDesc(10L, false))
                .thenReturn(List.of(h1, h2));
        when(habitMapper.toDto(any(Habit.class))).thenAnswer(inv -> {
            Habit h = inv.getArgument(0);
            return HabitDto.builder().id(h.getId()).name(h.getName()).build();
        });

        HabitLog log1Yesterday = HabitLog.builder().habitId(1L).logDate(today.minusDays(1)).completed(true).build();
        HabitLog log1Today = HabitLog.builder().habitId(1L).logDate(today).completed(true).note("Done").build();
        HabitLog log2Today = HabitLog.builder().habitId(2L).logDate(today).completed(false).build();

        when(habitLogRepository.findAllByHabitIdInOrderByLogDateAsc(List.of(1L, 2L)))
                .thenReturn(List.of(log1Yesterday, log1Today, log2Today));

        DashboardSummaryDto summary = habitLogService.getDashboardSummary(10L, zoneId);

        assertEquals(1, summary.getTodayCompletedCount());
        assertEquals(2, summary.getTodayScheduledCount());
        assertEquals(50.0, summary.getOverallCompletionRate());
        assertEquals(2, summary.getTodayHabits().size());
        assertEquals(2, summary.getTodayHabits().get(0).getCurrentStreak());
        assertEquals("Done", summary.getTodayHabits().get(0).getNoteToday());
        assertEquals(0, summary.getTodayHabits().get(1).getCurrentStreak());

        verify(habitLogRepository, times(1)).findAllByHabitIdInOrderByLogDateAsc(List.of(1L, 2L));
        verify(habitLogRepository, never()).findAllByHabitIdOrderByLogDateAsc(anyLong());
        verify(habitLogRepository, never()).findAllByHabitIdInAndLogDate(any(), any());
        verify(habitLogRepository, never()).findAllByHabitIdInAndLogDateBetween(any(), any(), any());
    }
}
