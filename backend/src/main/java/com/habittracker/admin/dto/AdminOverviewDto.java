package com.habittracker.admin.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class AdminOverviewDto {
    private long totalUsers;
    private long activeUsers;
    private long inactiveUsers;
    private long adminUsers;
    private long activeTodayUsers;
    private long totalHabits;
    private long activeHabits;
    private long totalCheckInsToday;
    private long totalCompletedCheckIns;
}
