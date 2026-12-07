package com.habittracker.habit.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class BackupRestoreSummaryDto {
    private int habitsCreated;
    private int habitsMatched;
    private int logsRestored;
}
