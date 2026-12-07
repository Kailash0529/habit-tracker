package com.habittracker.admin.dto;

import com.habittracker.habit.dto.HabitDto;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class AdminUserHabitDto {
    private HabitDto habit;
    private boolean completedToday;
    private int currentStreak;
    private int longestStreak;
    private int totalCompletedDays;
    private double completionRate;
}
